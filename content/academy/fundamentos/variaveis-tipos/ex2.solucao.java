import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int a = sc.nextInt();
        int b = sc.nextInt();
        System.out.println("Antes: a=" + a + " b=" + b);
        int aux = a;   // guarda o valor de a
        a = b;         // a recebe b
        b = aux;       // b recebe o a antigo
        System.out.println("Depois: a=" + a + " b=" + b);
    }
}
