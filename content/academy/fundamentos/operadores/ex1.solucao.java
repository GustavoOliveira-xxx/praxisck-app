import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int a = sc.nextInt();
        int b = sc.nextInt();
        // parênteses: primeiro a conta, depois junta com o texto
        System.out.println("Soma: " + (a + b));
        System.out.println("Diferença: " + (a - b));
        System.out.println("Produto: " + (a * b));
        System.out.println("Quociente: " + (a / b)); // divisão inteira
        System.out.println("Resto: " + (a % b));
    }
}
